//! Regression for the failed high-current temperature endpoint.
#[allow(dead_code)] #[path="thermal.rs"] mod thermal;
#[test]
fn high_current_temperature_endpoint_keeps_energy_budget() {
    let row=thermal::current_case(64,2048,64.,0.,1.).unwrap();
    assert!(row[0]>500.&&row[0]<1000.);
    assert!(row[12]<1e-10);
    assert_eq!(row[7],0.);
    assert!(row[8]>0.);
}
