#include <mpi.h>
#include <stdio.h>

int main(int argc, char **argv)
{
    int local = 1, sum = 0;
    MPI_Init(&argc, &argv);
    MPI_Allreduce(&local, &sum, 1, MPI_INT, MPI_SUM, MPI_COMM_WORLD);
    int status = MPI_Finalize();
    printf("sum=%d finalize=%d\n", sum, status);
    return status;
}
