// Native electromagnetic transport. This does not simulate a discharge or neutron reactions.
#include "G4RunManager.hh"
#include "G4VUserDetectorConstruction.hh"
#include "G4VModularPhysicsList.hh"
#include "G4EmStandardPhysics_option4.hh"
#include "G4EmStandardPhysicsSS.hh"
#include "G4EmLivermorePhysics.hh"
#include "G4ProductionCutsTable.hh"
#include "G4StepLimiterPhysics.hh"
#include "G4NistManager.hh"
#include "G4Isotope.hh"
#include "G4Element.hh"
#include "G4PhysicalConstants.hh"
#include "G4Event.hh"
#include "G4Step.hh"
#include "G4Box.hh"
#include "G4Tubs.hh"
#include "G4LogicalVolume.hh"
#include "G4PVPlacement.hh"
#include "G4UserLimits.hh"
#include "G4ParticleGun.hh"
#include "G4Electron.hh"
#include "G4UserEventAction.hh"
#include "G4UserSteppingAction.hh"
#include "G4VUserPrimaryGeneratorAction.hh"
#include "G4SystemOfUnits.hh"
#include "Randomize.hh"
#include <array>
#include <algorithm>
#include <cmath>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <stdexcept>
#include <vector>

struct Config {
  bool target; int events, seed; double energy, cut, step;
  std::string material, spectrum, output;
};
struct Scores {
  // Scores contain 32 depth bins, escape, backscatter count, and two material totals.
  std::array<double,36> event{}, sum{}, square{}, cross{};
  double input=0, inputSquare=0, maxClosure=0;
};
class Detector : public G4VUserDetectorConstruction {
  Config c;
public:
  explicit Detector(Config value):c(value){}
  G4VPhysicalVolume* Construct() override {
    auto n=G4NistManager::Instance();
    auto world=new G4LogicalVolume(new G4Box("world",500*mm,500*mm,500*mm),n->FindOrBuildMaterial("G4_Galactic"),"world");
    auto physical=new G4PVPlacement(nullptr,{},world,"world",nullptr,false,0,true);
    // The material file contains density, then elemental mass fractions. Isotope effects enter film mass density and H/Li fractions.
    std::ifstream file(c.material); double density; int count;
    if(!(file>>density>>count)||density<=0||count<1)throw std::runtime_error("Invalid material header");
    auto backing=new G4Material("backing",density*g/cm3,count);
    double total=0; for(int i=0;i<count;++i){std::string symbol;double fraction;
      if(!(file>>symbol>>fraction)||fraction<=0)throw std::runtime_error("Invalid mass fraction");
      backing->AddElement(n->FindOrBuildElement(symbol),fraction);total+=fraction;
    }
    if(std::abs(total-1)>1e-10)throw std::runtime_error("Mass fractions do not sum to one");
    for(int i=0;i<16;++i){
      double low=i==0?0:std::pow(10.,-3+6*i/16.)*um,high=std::pow(10.,-3+6*(i+1)/16.)*um;
      auto back=new G4LogicalVolume(new G4Tubs("backing",0,70*mm,(high-low)/2,0,twopi),backing,"backing");
      back->SetUserLimits(new G4UserLimits(c.step*um));
      new G4PVPlacement(nullptr,{0,0,(low+high)/2},back,"backing",world,false,16+i,true);
    }
    if(c.target){
      auto film=new G4Material("Li7H3 electronic mixture",.016658615458168068*g/cm3,2);
      auto lithium=new G4Element("Li7","Li7",1);
      lithium->AddIsotope(new G4Isotope("Li7",3,7,7.0160034366*g/mole),100*perCent);
      auto tritium=new G4Element("H3","H3",1);
      tritium->AddIsotope(new G4Isotope("H3",1,3,3.01604928132*g/mole),100*perCent);
      film->AddElement(lithium,1);film->AddElement(tritium,1);
      for(int i=0;i<16;++i){
        auto layer=new G4LogicalVolume(new G4Tubs("film",0,70*mm,um/32,0,twopi),film,"film");
        layer->SetUserLimits(new G4UserLimits(std::min(c.step,.01)*um));
        new G4PVPlacement(nullptr,{0,0,(-1+(i+.5)/16)*um},layer,"film",world,false,i,true);
      }
    }
    return physical;
  }
};
class Physics : public G4VModularPhysicsList {
public:
  Physics(const std::string& model,double cut){
    SetVerboseLevel(0);SetDefaultCutValue(cut*um);
    if(model=="single")RegisterPhysics(new G4EmStandardPhysicsSS(0));
    else if(model=="livermore")RegisterPhysics(new G4EmLivermorePhysics(0));
    else RegisterPhysics(new G4EmStandardPhysics_option4(0));
    RegisterPhysics(new G4StepLimiterPhysics());
  }
  void SetCuts() override {
    G4ProductionCutsTable::GetProductionCutsTable()->SetEnergyRange(100*eV,1*GeV);
    for(const auto& particle:{"gamma","e-","e+"})SetCutValue(defaultCutValue,particle);
    SetCutsWithDefault();
  }
};
class Source : public G4VUserPrimaryGeneratorAction {
  Config c; G4ParticleGun gun{1}; std::vector<double> energies,cdf;
public:
  explicit Source(Config value):c(value){
    gun.SetParticleDefinition(G4Electron::Definition());
    if(c.target){std::ifstream file(c.spectrum);double e,p,total=0;
      while(file>>e>>p){if(e<=0||p<=0)throw std::runtime_error("Invalid beta spectrum");energies.push_back(e);cdf.push_back(total+=p);}
      if(energies.empty()||std::abs(total-1)>1e-10)throw std::runtime_error("Invalid beta normalization");
    }
  }
  void GeneratePrimaries(G4Event* event) override {
    double energy=c.energy;
    if(c.target){
      auto i=std::lower_bound(cdf.begin(),cdf.end(),G4UniformRand())-cdf.begin();energy=energies.at(i);
      double r=70*mm*std::sqrt(G4UniformRand()),phi=twopi*G4UniformRand(),mu=2*G4UniformRand()-1,angle=twopi*G4UniformRand();
      gun.SetParticlePosition({r*std::cos(phi),r*std::sin(phi),-um*G4UniformRand()});
      gun.SetParticleMomentumDirection({std::sqrt(1-mu*mu)*std::cos(angle),std::sqrt(1-mu*mu)*std::sin(angle),mu});
    }else{gun.SetParticlePosition({0,0,-nm});gun.SetParticleMomentumDirection({0,0,1});}
    gun.SetParticleEnergy(energy*eV);gun.GeneratePrimaryVertex(event);
  }
};
class Event : public G4UserEventAction {
  Scores& s;
public:
  explicit Event(Scores& value):s(value){}
  void BeginOfEventAction(const G4Event*) override{s.event.fill(0);}
  void EndOfEventAction(const G4Event* event) override {
    double energy=event->GetPrimaryVertex()->GetPrimary()->GetKineticEnergy()/eV,total=0;
    for(int i=0;i<36;++i){double x=s.event[i];s.sum[i]+=x;s.square[i]+=x*x;s.cross[i]+=x*energy;if(i<33)total+=x;}
    s.input+=energy;s.inputSquare+=energy*energy;s.maxClosure=std::max(s.maxClosure,std::abs(total-energy)/energy);
  }
};
class Step : public G4UserSteppingAction {
  Scores& s; bool target;
public:
  Step(Scores& value,bool mode):s(value),target(mode){}
  void UserSteppingAction(const G4Step* step) override {
    auto pre=step->GetPreStepPoint(),post=step->GetPostStepPoint();
    int copy=pre->GetPhysicalVolume()->GetCopyNo();
    if(pre->GetPhysicalVolume()->GetName()!="world"){
      double deposition=step->GetTotalEnergyDeposit()/eV;
      s.event[copy]+=deposition;s.event[copy<16?34:35]+=deposition;
      if(post->GetStepStatus()==fGeomBoundary && post->GetPosition().z()<=(target?-um:0)+1e-9*mm
          && step->GetTrack()->GetDefinition()==G4Electron::Definition() && post->GetKineticEnergy()>=50*eV)
        s.event[33]+=1;
    }
    if(post->GetStepStatus()==fWorldBoundary)s.event[32]+=post->GetKineticEnergy()/eV;
  }
};
int main(int argc,char** argv){
  try{
    if(argc!=11)throw std::runtime_error("Usage: target-electrons target|beam material spectrum energyEV events seed cutUM stepUM option4|livermore|single output");
    Config c{std::string(argv[1])=="target",std::stoi(argv[5]),std::stoi(argv[6]),std::stod(argv[4]),std::stod(argv[7]),std::stod(argv[8]),argv[2],argv[3],argv[10]};
    if((std::string(argv[1])!="target"&&std::string(argv[1])!="beam")||c.events<2||c.seed<=0||c.energy<=0||c.cut<=0||c.step<=0)
      throw std::runtime_error("Invalid run parameters");
    if(std::string(argv[9])!="option4"&&std::string(argv[9])!="livermore"&&std::string(argv[9])!="single")throw std::runtime_error("Unknown physics list");
    CLHEP::HepRandom::setTheSeed(c.seed);Scores scores;
    auto manager=new G4RunManager;
    auto physics=new Physics(argv[9],c.cut);
    manager->SetUserInitialization(new Detector(c));manager->SetUserInitialization(physics);
    manager->SetUserAction(new Source(c));manager->SetUserAction(new Event(scores));manager->SetUserAction(new Step(scores,c.target));
    manager->Initialize();manager->BeamOn(c.events);
    G4ProductionCutsTable::GetProductionCutsTable()->DumpCouples();
    std::ofstream out(c.output);out<<std::setprecision(17)<<"{\"events\":"<<c.events<<",\"inputEV\":"<<scores.input<<",\"maxRelativeEnergyResidual\":"<<scores.maxClosure<<",\"scores\":[";
    for(int i=0;i<36;++i){if(i)out<<',';double ratio=scores.sum[i]/scores.input;
      double variance=std::max(0.,scores.square[i]-2*ratio*scores.cross[i]+ratio*ratio*scores.inputSquare);
      out<<"{\"sum\":"<<scores.sum[i]<<",\"energyRatio\":"<<ratio<<",\"ratioSE\":"<<std::sqrt(variance*c.events/(c.events-1))/scores.input<<"}";
    }
    double mean=scores.sum[33]/c.events;
    out<<"],\"backscatterCountPerPrimary\":"<<mean<<",\"backscatterCountSE\":"
       <<std::sqrt(std::max(0.,scores.square[33]/c.events-mean*mean)/(c.events-1))<<"}\n";delete manager;
    return scores.maxClosure<1e-6?0:2;
  }catch(const std::exception& error){std::cerr<<error.what()<<'\n';return 1;}
}
